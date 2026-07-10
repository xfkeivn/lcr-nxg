*** Settings ***
    Documentation        验证 gateway.dbc 中 ESPMsg.ESPEnabled（ESP使能）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN ESPMsg.ESPEnabled 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 ESPMsg.ESPEnabled（ESP使能）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_073] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / ESPMsg (0x111)
    [Teardown]    Log    [TC_CAN_073] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.ESPMsg.ESPEnabled
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.ESPMsg}    ${CAN.Gateway.ESPMsg.ESPEnabled}    >= 0
    Log    CAN.Gateway.ESPMsg.ESPEnabled 断言通过: >= 0

*** Keywords ***
