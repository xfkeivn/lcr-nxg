*** Settings ***
    Documentation        验证 gateway.dbc 中 LightMsg.HeadLight（前大灯）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN LightMsg.HeadLight 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 LightMsg.HeadLight（前大灯）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_033] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / LightMsg (0x107)
    [Teardown]    Log    [TC_CAN_033] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.LightMsg.HeadLight
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.LightMsg}    ${CAN.Gateway.LightMsg.HeadLight}    >= 0
    Log    CAN.Gateway.LightMsg.HeadLight 断言通过: >= 0

*** Keywords ***
