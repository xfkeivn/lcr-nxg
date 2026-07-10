*** Settings ***
    Documentation        验证 gateway.dbc 中 PowerMsg.PowerMode（电源模式）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN PowerMsg.PowerMode 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 PowerMsg.PowerMode（电源模式）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_096] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / PowerMsg (0x116)
    [Teardown]    Log    [TC_CAN_096] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.PowerMsg.PowerMode
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.PowerMsg}    ${CAN.Gateway.PowerMsg.PowerMode}    >= 0
    Log    CAN.Gateway.PowerMsg.PowerMode 断言通过: >= 0

*** Keywords ***
