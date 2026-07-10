*** Settings ***
    Documentation        验证 gateway.dbc 中 ESPMsg.YawRate（横摆角速度）信号值 >= -100
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN ESPMsg.YawRate 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 ESPMsg.YawRate（横摆角速度）信号值 >= -100
    [Setup]    Run Keywords    Log    [TC_CAN_075] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / ESPMsg (0x111)
    [Teardown]    Log    [TC_CAN_075] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.ESPMsg.YawRate
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.ESPMsg}    ${CAN.Gateway.ESPMsg.YawRate}    >= -100
    Log    CAN.Gateway.ESPMsg.YawRate 断言通过: >= -100

*** Keywords ***
